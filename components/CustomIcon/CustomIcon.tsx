import { Image } from "expo-image";

export type IconName =
  | "circle-check-big"
  | "house"
  | "octagon-alert"
  | "settings"
  | "message-circle-plus"
  | "edit-map"
  | "pencil-ruler"
  | "more-options"
  | "stroke-thin"
  | "stroke-medium"
  | "stroke-thick"
  | "key-plan"
  | "filter"
  | "camera"
  | "x-icon"
  | "checked-radio"
  | "unchecked-radio"
  | "arrow-right"
  | "chevrons-up-down"
  | "trash-2"
  | "filter-active"
  | "camera-plus"
  | "mic"
  | "square"
  | "images";

type Props = {
  name: IconName;
  size: number;
  color: string;
};

const ICON_MAPS: Record<IconName, string> = {
  "edit-map": require("./icons/edit-map.svg"),
  "circle-check-big": require("./icons/circle-check-big.svg"),
  house: require("./icons/house.svg"),
  settings: require("./icons/settings.svg"),
  "octagon-alert": require("./icons/octagon-alert.svg"),
  "message-circle-plus": require("./icons/message-circle-plus.svg"),
  "pencil-ruler": require("./icons/pencil-ruler.svg"),
  "more-options": require("./icons/more-options.svg"),
  "stroke-thin": require("./icons/stroke-thin.svg"),
  "stroke-medium": require("./icons/stroke-medium.svg"),
  "stroke-thick": require("./icons/stroke-thick.svg"),
  camera: require("./icons/camera.svg"),
  "key-plan": require("./icons/key-plan.svg"),
  filter: require("./icons/filter.svg"),
  "x-icon": require("./icons/x.svg"),
  "chevrons-up-down": require("./icons/chevrons-up-down.svg"),
  "checked-radio": require("./icons/checked-radio.svg"),
  "unchecked-radio": require("./icons/unchecked-radio.svg"),
  "arrow-right": require("./icons/arrow-right.svg"),
  "trash-2": require("./icons/trash-2.svg"),
  "filter-active": require("./icons/filter-active.svg"),
  "camera-plus": require("./icons/camera-plus.svg"),
  mic: require("./icons/mic.svg"),
  square: require("./icons/square.svg"),
  images: require("./icons/images.svg"),
};

const CustomIcon = ({ name, size, color }: Props) => {
  return (
    <Image
      contentFit="fill"
      style={{ width: size, height: size, tintColor: color }}
      source={ICON_MAPS[name]}
    />
  );
};

export default CustomIcon;
