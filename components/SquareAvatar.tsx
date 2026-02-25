import classNames from "classnames";
import { Image } from "expo-image";
import { Box } from "./ui/box";
import { Text } from "./ui/text";

const SquareAvatar = ({
  uri,
  name = "",
  badgeCount,
  size = "md",
  className = "",
  isDisabled = false,
  nameClassName,
  imageClassName,
}: {
  uri: string;
  name?: string;
  size?: "md" | "sm";
  badgeCount?: number;
  className?: string;
  imageClassName?: string;
  nameClassName?: string;
  isDisabled?: boolean;
}) => {
  return (
    <Box className={classNames("pt-[15] pb-[25]", className)}>
      <Box className="flex flex-col items-center relative">
        <Box
          className={classNames(
            "rounded-lg overflow-hidden",
            {
              "w-[60] h-[60]": size === "md",
              "w-[30] h-[30]": size === "sm",
              "opacity-65": isDisabled,
              "bg-black justify-center items-center": !uri,
            },
            imageClassName,
          )}
        >
          {uri ? (
            <Image
              source={{ uri }}
              style={{ flex: 1, resizeMode: "stretch" }}
            />
          ) : (
            <Text size="xs" className="color-typography-white text-center">
              {name}
            </Text>
          )}
        </Box>
        {badgeCount && (
          <Box className="w-[22] h-[22] bg-info-500 rounded-full absolute -right-[4] -top-[4] justify-center items-center">
            <Text size="xs" className="text-typography-white">
              {badgeCount}
            </Text>
          </Box>
        )}
        <Text
          size="xs"
          className={classNames(
            "absolute text-center text-typography-black z-20 bg-slate-100 border-gray-300 px-3 py-1 border rounded-full font-geistMedium",
            size === "md" ? "bottom-[-16px]" : "bottom-[-12px]",
            nameClassName,
          )}
        >
          {name}
        </Text>
      </Box>
    </Box>
  );
};

export default SquareAvatar;
