import { rooms as pyonChenRooms, layoutsByRoom as pyonChenLayouts } from "./buildings/pyon-chen/rooms";
import { rooms as johnsonWhittleRooms, layoutsByRoom as johnsonWhittleLayouts } from "./buildings/johnson-whittle/rooms";

export const residenceHalls = [
  { id: "pyon-chen", name: "Pyon-Chen Hall", rooms: pyonChenRooms,
    featuredRoomId: pyonChenRooms.find((room) => room.plan?.roomNumber === "4136")?.id ?? pyonChenRooms[0].id },
  { id: "johnson-whittle", name: "Johnson-Whittle Hall", rooms: johnsonWhittleRooms,
    featuredRoomId: johnsonWhittleRooms.find((room) => room.plan?.roomNumber === "2235")?.id ?? johnsonWhittleRooms[0].id },
];
export const rooms = residenceHalls.flatMap((hall) => hall.rooms);
export const layoutsByRoom = { ...pyonChenLayouts, ...johnsonWhittleLayouts };
