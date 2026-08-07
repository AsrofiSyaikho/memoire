// GET /oauth2/authorize — redirect user ke consent screen Google
// GET /oauth2/callback  — terima authorization code, tukar jadi refresh_token
// GET /oauth2/status    — cek apakah akun Google Drive sudah terhubung
import { Elysia, t } from "elysia";
import { getAuthUrl, handleOAuthCallback, isDriveAuthorized } from "../storage/drive";

export const oauthRoutes = new Elysia()
  .get("/oauth2/authorize", ({ redirect }) => {
    return redirect(getAuthUrl());
  })
  .get(
    "/oauth2/callback",
    async ({ query }) => {
      if (query.error) {
        throw new Error(`Authorize dibatalkan/gagal: ${query.error}`);
      }
      if (!query.code) {
        throw new Error("Callback tidak menyertakan authorization code");
      }
      await handleOAuthCallback(query.code);
      return {
        status: "authorized",
        message: "Google Drive berhasil terhubung. Tab ini boleh ditutup.",
      };
    },
    {
      query: t.Object({
        code: t.Optional(t.String()),
        error: t.Optional(t.String()),
      }),
    }
  )
  .get("/oauth2/status", () => {
    return { authorized: isDriveAuthorized() };
  });