import { google } from "googleapis";
import { storage } from "./storage";

const UNVEIL_FOLDER_NAME = "Unveil";

function makeOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_CALLBACK_URL,
  );
}

async function getAuthedClient(userId: string) {
  const token = await storage.getOAuthToken(userId, "google");
  if (!token) throw new Error("Google account not linked");

  const client = makeOAuth2Client();
  client.setCredentials({
    access_token: token.accessToken,
    refresh_token: token.refreshToken ?? undefined,
    expiry_date: token.expiresAt?.getTime(),
  });

  // Auto-refresh if expired
  client.on("tokens", async (newTokens) => {
    await storage.upsertOAuthToken(userId, "google", {
      accessToken: newTokens.access_token!,
      refreshToken: newTokens.refresh_token ?? undefined,
      expiresAt: newTokens.expiry_date ? new Date(newTokens.expiry_date) : undefined,
    });
  });

  return client;
}

async function getOrCreateUnveilFolder(drive: ReturnType<typeof google.drive>): Promise<string> {
  const res = await drive.files.list({
    q: `name='${UNVEIL_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: "files(id)",
    spaces: "drive",
  });

  if (res.data.files && res.data.files.length > 0) {
    return res.data.files[0].id!;
  }

  const folder = await drive.files.create({
    requestBody: { name: UNVEIL_FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" },
    fields: "id",
  });
  return folder.data.id!;
}

export async function exportToDrive(
  userId: string,
  fileName: string,
  content: string,
  mimeType: "text/csv" | "text/plain" = "text/csv",
): Promise<string> {
  const auth = await getAuthedClient(userId);
  const drive = google.drive({ version: "v3", auth });
  const folderId = await getOrCreateUnveilFolder(drive);

  // Remove existing file with the same name in the folder to avoid duplicates
  const existing = await drive.files.list({
    q: `name='${fileName}' and '${folderId}' in parents and trashed=false`,
    fields: "files(id)",
  });
  if (existing.data.files?.length) {
    await drive.files.delete({ fileId: existing.data.files[0].id! });
  }

  const file = await drive.files.create({
    requestBody: { name: fileName, parents: [folderId] },
    media: { mimeType, body: content },
    fields: "id,webViewLink",
  });

  return file.data.webViewLink ?? `https://drive.google.com/file/d/${file.data.id}/view`;
}

export async function sendGmail(
  userId: string,
  to: string,
  subject: string,
  body: string,
): Promise<void> {
  const auth = await getAuthedClient(userId);
  const gmail = google.gmail({ version: "v1", auth });

  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\r\n");

  const encoded = Buffer.from(message).toString("base64url");
  await gmail.users.messages.send({ userId: "me", requestBody: { raw: encoded } });
}

export { makeOAuth2Client };
