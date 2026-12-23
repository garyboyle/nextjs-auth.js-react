import NextAuth from "next-auth";
import EmailProvider from "next-auth/providers/email";
import { MongoDBAdapter } from "@next-auth/mongodb-adapter";
import clientPromise from "../../../src/lib/mongodb";

export default NextAuth({
  adapter: MongoDBAdapter(clientPromise),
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
});
// import NextAuth from "next-auth";
// import Providers from "next-auth/providers";

// const options = {
//   // Configure one or more authentication providers
//   providers: [
//     Providers.Email({
//       server: {
//         host: process.env.EMAIL_SERVER_HOST,
//         port: process.env.EMAIL_SERVER_PORT,
//         auth: {
//           user: process.env.EMAIL_SERVER_USER,
//           pass: process.env.EMAIL_SERVER_PASSWORD,
//         },
//       },
//       from: process.env.EMAIL_FROM,
//     }),
//   ],
//   database: process.env.DATABASE_URL,
//   secret: "some secret",

//   session: {
//     // Use JSON Web Tokens for session instead of database sessions.
//     // This option can be used with or without a database for users/accounts.
//     // Note: `jwt` is automatically set to `true` if no database is specified.
//     jwt: true,

//     // Seconds - How long until an idle session expires and is no longer valid.
//     // maxAge: 30 * 24 * 60 * 60, // 30 days

//     // Seconds - Throttle how frequently to write to database to extend a session.
//     // Use it to limit write operations. Set to 0 to always update the database.
//     // Note: This option is ignored if using JSON Web Tokens
//     // updateAge: 24 * 60 * 60, // 24 hours
//   },

//   // JSON Web tokens are only used for sessions if the `jwt: true` session
//   // option is set - or by default if no database is specified.
//   // https://next-auth.js.org/configuration/options#jwt
//   jwt: {
//     // A secret to use for key generation (you should set this explicitly)
//     // secret: 'INp8IvdIyeMcoGAgFGoA61DdBglwwSqnXJZkgz8PSnw',
//     // Set to true to use encryption (default: false)
//     // encryption: true,
//     // You can define your own encode/decode functions for signing and encryption
//     // if you want to override the default behaviour.
//     // encode: async ({ secret, token, maxAge }) => {},
//     // decode: async ({ secret, token, maxAge }) => {},
//   },

//   // You can define custom pages to override the built-in pages.
//   // The routes shown here are the default URLs that will be used when a custom
//   // pages is not specified for that route.
//   // https://next-auth.js.org/configuration/pages
//   pages: {
//     // signIn: '/api/auth/signin',  // Displays signin buttons
//     // signOut: '/api/auth/signout', // Displays form with sign out button
//     // error: '/api/auth/error', // Error code passed in query string as ?error=
//     // verifyRequest: '/api/auth/verify-request', // Used for check email page
//     // newUser: null // If set, new users will be directed here on first sign in
//   },
// };

// export default (req, res) =>  NextAuth(req, res, options);
