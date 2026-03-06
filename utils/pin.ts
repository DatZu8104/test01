import { Pin } from "@/api/keyplans";

export const sortPins = (pins: Pin[]) => {
  return pins.sort(
    (a, b) =>
      new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
};
export const filterPinsHasPhoto = (pins: Pin[]) => {
  return pins.filter(({ presigned_url }) => presigned_url);
};

export const filterPinById = (pin: Pin[], selectedPinId: number) => {
  return pin.filter((item) => item.id === selectedPinId);
};
