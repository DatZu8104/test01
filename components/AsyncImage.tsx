import classNames from "classnames";
import { Image, ImageProps, ImageStyle } from "expo-image";
import { useState } from "react";
import { Dimensions } from "react-native";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Skeleton, SkeletonText } from "./ui/skeleton";

const { width, height } = Dimensions.get("window");

interface AsyncImageProps extends Omit<ImageProps, "source"> {
  source: ImageProps["source"];
  widthPercentage?: number;
  heightPercentage?: number;
  style?: ImageStyle;
  fullSize?: boolean;
}

const AsyncImage = ({ source, ...props }: AsyncImageProps) => {
  const [isLoading, setIsLoading] = useState(true);

  if (props.widthPercentage) {
    props.style = {
      ...(props.style || {}),
      width: width * (props.widthPercentage || 1),
    };
  }

  if (props.heightPercentage) {
    props.style = {
      ...(props.style || {}),
      height: height * (props.heightPercentage || 1),
    };
  }

  return (
    <Box className={props.className}>
      <Image
        cachePolicy="memory-disk"
        style={{ flex: 1, width: "100%" }}
        source={source}
        onLoadEnd={() => setIsLoading(false)}
        {...props}
      />
      {isLoading && (
        <Box
          className={classNames(
            "w-[175px] gap-4 p-3 rounded-md bg-background-100 absolute top-0 left-0",
            {
              "w-full h-full": props.fullSize,
            },
          )}
        >
          <Skeleton variant="sharp" className="h-[50px]" />
          <SkeletonText _lines={3} className="h-3" />
          <HStack className="gap-2 align-middle">
            <Skeleton variant="circular" className="h-[24px] w-[24px] mr-2" />
            <SkeletonText _lines={2} gap={1} className="h-2 w-2/5" />
          </HStack>
        </Box>
      )}
    </Box>
  );
};

export default AsyncImage;
