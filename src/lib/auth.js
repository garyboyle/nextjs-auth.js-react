import { getServerSession } from "next-auth/next";
import EmailProvider from "next-auth/providers/email";
import PostgresAdapter from "@auth/pg-adapter";
import pool from "./pg";

export const authOptions = {
  adapter: PostgresAdapter(pool),
  providers: [
    // Passwordless / email sign in
    EmailProvider({
      server: {
        host: process.env.EMAIL_SERVER_HOST,
        port: process.env.EMAIL_SERVER_PORT,
        // Skip auth when no credentials are set (e.g. local MailHog)
        auth: process.env.EMAIL_SERVER_USER
          ? {
              user: process.env.EMAIL_SERVER_USER,
              pass: process.env.EMAIL_SERVER_PASSWORD,
            }
          : undefined,
      },
      from: process.env.EMAIL_FROM,
    }),
  ],
};

// The signed-in session as plain JSON (safe to return from getServerSideProps),
// or null. The user's email is the key for all of their data.
export async function getSession(req, res) {
  const session = await getServerSession(req, res, authOptions);
  return session?.user?.email ? JSON.parse(JSON.stringify(session)) : null;
}
