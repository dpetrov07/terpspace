# <img src="public/terpspace.svg" alt="" width="40"> TerpSpace

**Plan your UMD dorm room in 3D before move-in.**

[Open TerpSpace](https://terpspace.vercel.app/)

## Overview

Will a mini fridge fit beside your desk? How much storage can you fit under a raised bed? TerpSpace helps University of Maryland students try out arrangements before buying furniture or packing for campus.

Choose your residence hall and a single or double. Each example uses measured room dimensions and shows where the doors, windows and closets are. Your assigned room may differ.

## Features

- **Interactive 3D planning** — Drag and rotate furniture in perspective or switch to a top-down view to compare arrangements.
- **Furniture customization** — Adjust bed height, change colors and stack compatible pieces.
- **Real products** — Try 137 items from retailers including IKEA, Target and Walmart. Check dimensions, prices and links to product listings.
- **Collision detection** — The planner checks for overlapping furniture as you place items.
- **First-person exploration** — Walk through the room with WASD and drag to look around.
- **Saved layouts** — Select **Save Layout** to reopen your design in the same browser on the same device. No account required.

## Supported Residence Halls

Each hall has one representative single and one representative double.

- Centreville Hall
- Cumberland Hall
- Easton Hall
- Hagerstown Hall
- Johnson-Whittle Hall
- Oakland Hall
- Prince Frederick Hall
- Pyon-Chen Hall

## Technology Stack

- **Web app** — Next.js, React and TypeScript power the interface. Three.js, React Three Fiber and Drei render the interactive rooms.
- **[Floor plan processing](docs/BUILDING_PIPELINE.md)** — Python and PyMuPDF extract geometry from vector PDFs. Reviewed measurements become room layouts with walls, openings and closets.
- **[3D furniture generation](docs/FURNITURE_GENERATION.md)** — TripoSR estimates shapes from product photos. Blender fits models to product dimensions and exports GLB files. Campus furniture is modeled from measurements.

## Getting Started

Clone the repository and run these commands from its root with Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The public examples work without API keys or generation tools.

**Private development** requires authorized room catalogs supplied separately. Restore the catalog index and hall files under `private/room-data/`, then run `npm run dev:private` instead of `npm run dev`. Open [127.0.0.1:3000](http://127.0.0.1:3000). The public repository excludes these catalogs and the source floor plans.

## Project Status

TerpSpace currently offers 16 example rooms across eight halls. The [roadmap](PROJECT_ROADMAP.md) includes expanding hall and furniture coverage, refining room details and improving mobile performance.

## Public beta

The planner includes a first-use tutorial, 137 catalog products and a shopping list. Layouts and ownership choices stay in the current browser. My Rooms reopens saved layouts from the homepage.

For deployment, configure PostHog for anonymous product usage and enable Vercel Web Analytics and Speed Insights. See the [analytics setup, event inventory and release checks](docs/ANALYTICS.md). Run `npm run build` for a public build. The sitemap lists public routes only.
