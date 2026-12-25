import type { FurnitureId } from "./furniture";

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
  swingUnknown?: boolean;
  closetDoor?: boolean;
  doorLeaf?: { width: number; hingeOffset: number; extendsTowardStart: boolean; openAngleDegrees: number };
  planSource: SourceInfo;
  verticalSource: SourceInfo;
};

export type Point = { x: number; z: number };
export type RoomUse = {
  status: "likely-bedroom" | "uncertain" | "excluded";
  reviewedAt: string;
  evidence: readonly string[];
  warnings: readonly string[];
};
export type Wall = {
  id: string;
  start: Point;
  end: Point;
  thickness: number;
  kind?: "physical" | "interior" | "allocation";
  render?: false;
  // Omitted: use room height placeholder. Null: height unknown, no vertical extrusion.
  height?: number | null;
};

export type FurniturePlacement = {
  id: string;
  furnitureId: FurnitureId;
  x: number;
  z: number;
  elevation?: number;
  supportId?: string;
  manualRotation?: boolean;
  bedHeight?: "low" | "medium" | "high";
  color?: string;
  rotation: number;
};

export type FixtureFootprint = {
  id: string;
  name: string;
  kind?: "sink" | "toilet" | "shower" | "hvac" | "counter";
  x: number;
  z: number;
  width: number;
  depth: number;
  front?: "x+" | "x-" | "z+" | "z-";
  source: SourceInfo;
};

export type AttachedSpace = {
  roomNumber: string;
  kind: "bathroom" | "bedroom" | "closet" | "other";
  notes?: string;
  walls: Wall[];
  fixtures: FixtureFootprint[];
  tracedSquareFeet: number;
  reportedArea?: { squareFeet: number; source: SourceInfo };
  source: SourceInfo;
};

// All distances are meters. Floor at y=0; x/z positions are footprint centers.
// Walls form an ordered closed loop with positive signed area in x/z.
// Their start points define the floor polygon, including concave notches.
// Openings/hinges use distances from their wall's start, along that wall.
// Orientation follows the source trace; it is not geographic north.
export type Room = {
  id: string;
  buildingId: string;
  intendedOccupancy?: 1 | 2;
  sidePocketWalls?: Wall[];
  floor: string;
  name: string;
  description?: string;
  plan?: { pdf: string; roomNumber: string };
  roomUse?: RoomUse;
  overlayReview?: "reviewed" | "pending";
  height: number;
  walls: Wall[];
  interiorWalls?: Wall[];
  floorOutline?: Point[];
  sources: { footprint: SourceInfo; height: SourceInfo; wallThickness: SourceInfo };
  openings: Opening[];
  fixtures: FixtureFootprint[];
  attachedSpaces?: AttachedSpace[];
  defaultLayout: { source: SourceInfo; furniture: FurniturePlacement[] };
  reportedArea?: { squareFeet: number; source: SourceInfo };
};

export type PlanGeometry = {
  walls: Wall[];
  interiorWalls?: Wall[];
  floorOutline?: Point[];
  openings: Omit<Opening, "planSource" | "verticalSource">[];
  fixtures: Omit<FixtureFootprint, "source">[];
  attachedSpaces?: {
    roomNumber: string;
    kind: AttachedSpace["kind"];
    notes?: string;
    walls: Wall[];
    fixtures: Omit<FixtureFootprint, "source">[];
    tracedSquareFeet: number;
    reportedArea?: { squareFeet: number; provenance: string; reference: string; areaBasis: string };
  }[];
  areaCheck: { tracedSquareFeet: number; envelopeSquareFeet: number; reportedSquareFeet?: number; differenceSquareFeet?: number; differencePercent?: number };
  pdfSha256: string;
  metersPerPoint: number;
  reportedArea?: { squareFeet: number; provenance: string; reference: string; areaBasis: string };
};
