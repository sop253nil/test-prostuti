# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Demo build (no backend)

`npm run build:demo` builds the whole site (homepage → /auth → /dashboard → profile → more) into
`demo/dist/` as a static page. It uses the same `src/` routes, components and `styles.css`; only the
backend is swapped for the in-browser demo backend in `demo/mock/` (accounts, study time, settings
and photos are saved in the browser's localStorage). The real site still uses Supabase.
