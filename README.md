## Frameworks, libraries, tools

![Libraries.io dependency status for GitHub repo](https://img.shields.io/librariesio/github/garyboyle/nextjs-nextauth-monk-react)

Initially this app was created using the [Create React App](https://github.com/facebook/create-react-app). This allows you to set up a [react](https://reactjs.org/) app with little to no configuration.

[Next.js](https://nextjs.org/) was then added to the project. You do have the option of creating a Next.js app from scratch but I wanted to test out retrofitting Next.js into a react app. Turns out it's fairly straight forward.

I wanted to play aroung with authentication, particulary OAuth and password-free sign in like the magic links that Slack uses so I opted for [NextAuth](https://next-auth.js.org/). To send the magic link I need an SMTP server. Locally I use a mail catcher, [MailHog](https://github.com/mailhog/MailHog), and in production [Mailjet](https://www.mailjet.com/), which is EU-hosted and has a free plan.

To store users, sessions and sign-in tokens NextAuth requires a database. I'm using [PostgreSQL](https://www.postgresql.org/) with the [node-postgres](https://node-postgres.com/) driver. The app creates its own tables when it starts.

## Running it locally

```sh
nvm use                      # Node 26
docker compose up -d         # Postgres and MailHog
cp .env.example .env.local   # the defaults match docker compose
npm install
npm run dev                  # http://localhost:3000
```

Sign in with any email address and open the magic link from MailHog at <http://localhost:8025>.

`npm run lint` runs ESLint and `npm test` runs the unit and end-to-end tests (the latter needs `docker compose up -d`).

## Deploying

The app is set up to run for free in the EU on [HostStack](https://hoststack.dev) (a Danish host) with its free Postgres. See [DEPLOY.md](DEPLOY.md).
