export type FurnitureKind = "bed" | "desk" | "dresser";

export type SourceInfo = {
  status: "verified" | "estimated" | "reported" | "placeholder";
  description: string;
  reference?: string;
};

export type Opening = {
  id: string;
  kind: "door" | "window";
  wallId: string;
  offset: number;
  width: number;
  bottom: number;
  height: number;
  innerWidth?: number;
  doorLeaf?: { width: number; hingeOffset: number; extendsTowardStart: boolean; openAngleDegrees: number };
  planSource: SourceInfo;
  verticalSource: SourceInfo;
};

export type Point = { x: number; z: number };
export type Wall = {
  id: string;
  start: Point;
  end: Point;
  thickness: number;
  // Omitted: use room height placeholder. Null: height unknown, no vertical extrusion.
  height?: number | null;
};

export type FurniturePlacement = {
  id: string;
  kind: FurnitureKind;
  x: number;
  z: number;
  rotation: number;
};

export type FixtureFootprint = {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  source: SourceInfo;
};

// All distances are meters. Floor at y=0; x/z positions are footprint centers.
// Walls form an ordered closed loop with positive signed area in x/z.
// Their start points define the floor polygon, including concave notches.
// Openings/hinges use distances from their wall's start, along that wall.
// Model -z faces the exterior; it is not geographic north.
export type Room = {
  id: string;
  name: string;
  height: number;
  walls: Wall[];
  sources: { footprint: SourceInfo; height: SourceInfo; wallThickness: SourceInfo };
  openings: Opening[];
  fixtures: FixtureFootprint[];
  defaultLayout: { source: SourceInfo; furniture: FurniturePlacement[] };
  reportedArea?: { squareFeet: number; source: SourceInfo };
};

export type PlanGeometry = {
  walls: Wall[];
  openings: Omit<Opening, "planSource" | "verticalSource">[];
  fixtures: Omit<FixtureFootprint, "source">[];
  areaCheck: { tracedSquareFeet: number; envelopeSquareFeet: number; reportedSquareFeet?: number; differenceSquareFeet?: number; differencePercent?: number };
  pdfSha256: string;
  metersPerPoint: number;
  reportedArea?: { squareFeet: number; provenance: string; reference: string; areaBasis: string };
};
