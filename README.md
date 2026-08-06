# GB Automotriz Storefront

Static, display-only storefront for GB Automotriz.

## Included

- New and seminuevo inventory pages with filtering
- Individual vehicle sales pages
- Distributor directory and 10 brand pages
- Searchable dealership locations
- Group services, company, and contact pages
- Responsive vehicle imagery and an optimized homepage video

## Local preview

From the repository root:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open `http://127.0.0.1:4173`.

No Docker, database, application backend, build command, or environment variables are
required.

## Deploying to Vercel

Import this repository as a new Vercel project. Use the repository root as the project
root, select no framework preset, and leave the build command and output directory empty.

`vercel.json` enables clean URLs and long-lived caching for public assets.

## Public data

- New inventory: `data/nuevos.json`
- Seminuevo inventory: `data/seminuevos.json`
- Distributor directory: `data/dealerships.json`

When a supplied vehicle image is unavailable, the storefront displays its pending-image
state instead of inventing a vehicle photo.

## Demo-only Ford image

`assets/brands/ford-ranger-black-feature-v2.jpg` is an AI-edited demo image derived
from a Ranger reference on the official
[Ford México Ranger 2025 product page](https://www.ford.mx/camiones/ranger/2025/).
Its black paint, background, and framing were generated for this static display demo;
it is not an official Ford campaign image. Confirm Ford's reuse permission before
using the source material in a commercial or production release.
