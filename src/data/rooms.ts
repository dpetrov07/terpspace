import { rooms as pyonChenRooms, layoutsByRoom as pyonChenLayouts } from "./buildings/pyon-chen/rooms";

export const residenceHalls = [
  { id: "pyon-chen", name: "Pyon-Chen Hall", rooms: pyonChenRooms,
    featuredRoomId: pyonChenRooms.find((room) => room.plan?.roomNumber === "4136")?.id ?? pyonChenRooms[0].id },
];
export const rooms = residenceHalls.flatMap((hall) => hall.rooms);
export const layoutsByRoom = { ...pyonChenLayouts };
