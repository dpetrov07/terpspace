# TerpSpace

TerpSpace is a 3D dorm room planner for University of Maryland students. The source is maintained in [dpetrov07/terpspace](https://github.com/dpetrov07/terpspace).

## Room planner

- Preview a representative single or double in **Pyon-Chen Hall** or **Johnson-Whittle Hall**.
- Arrange beds, desks, chairs and dressers. Rotate furniture, adjust bed height, stack compatible items, customize colors and undo or redo edits.
- Browse [78 products across 22 categories](src/data/product-catalog.json), including shelving, lighting, bedding and appliances. Retailer links are direct and prices may change.
- Use **Save Layout** to keep a layout in this browser’s localStorage. **Reset Layout** removes the current save. No account is required.

A desktop browser with WebGL works best for editing. **Feedback** opens the feedback form. FormSubmit forwards the displayed fields to [Daniel Petrov](mailto:danielpetrovmd@gmail.com). Saved layouts stay on the device. See **Privacy** and **Credits** in the app.

## Development

The app uses Next.js App Router, React, TypeScript and Three.js with React Three Fiber and Drei. Use Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). Run `npm run typecheck` for a quick check or `npm run build` followed by `npm start` to preview production. No environment file, API keys, Python or generation services are required.

### Room modes

**Public** is the default for development and the only production mode. [public-halls.json](src/data/public-halls.json) lists the published halls and measured horizontal dimensions for one typical single and double per hall. [examples.ts](src/data/examples.ts) rebuilds their footprints, closets and openings from those measurements. Numbered room mappings, source plans and full catalogs stay private.

**Private** is for authorized local development. Restore these Git-ignored files from a private backup, then run `npm run dev:private` and open [127.0.0.1:3000](http://127.0.0.1:3000).

```text
private/room-data/
  index.json
  pyon-chen.json
  johnson-whittle.json
```

The command sets `PRIVATE_ROOMS=1`, binds to loopback and uses a separate `.next-private/` cache. It loads 271 Pyon-Chen and 273 Johnson-Whittle rooms without regeneration. Keep this server local. Back up ignored catalogs and source files separately before cleaning a checkout.

### Optional generation

- **Rooms** — Restore the complete private `floor_plans/` tree, including vector samples, hall configurations, PDFs, Facilities records and reviewed traces. With Python 3 available, run `npm run generate:rooms` for Pyon-Chen or `npm run generate:johnson` for Johnson-Whittle. Each updates the private hall catalog and shared index. See the [building pipeline](docs/BUILDING_PIPELINE.md) and [room conventions](docs/ROOM_MODEL_CONVENTIONS.md).
- **Furniture** — Follow the [offline workflow](docs/FURNITURE_GENERATION.md) to publish approved models, thumbnails and catalog entries. Set `BLENDER_PYTHON` only if Blender uses a separate interpreter. Check the [asset inventory](docs/ASSET_LICENSES.md) and retain the [license notices](public/THIRD-PARTY-NOTICES.txt).

## Vercel deployment

1. Keep the original repository private. Its history contains plans and numbered catalogs. For a public repository, initialize a new Git history from a reviewed source snapshot without the original `.git/` directory.
2. Use the existing Vercel project linked to [dpetrov07/terpspace](https://github.com/dpetrov07/terpspace), with `main` as the production branch. Keep Next.js, Node.js 22, `npm ci` and `npm run build`. Leave the output directory at its default and `PRIVATE_ROOMS` unset.
3. Vercel supplies `VERCEL_PROJECT_PRODUCTION_URL` or, as a fallback, `VERCEL_URL` for social metadata. Local builds fall back to `http://localhost:3000`.
4. Enable [Web Analytics](https://vercel.com/docs/analytics/quickstart#enable-web-analytics-in-vercel) in the Vercel project before the production deployment. The root layout includes Web Analytics and Speed Insights on production Vercel deployments. Check both dashboards after the first visits.
5. Complete the [launch checks](PROJECT_ROADMAP.md) on a preview before promoting to production.
