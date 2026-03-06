import Logger from "@/api/Logger";
import { getViewUrlCached } from "@/utils/viewUrlCache";
import classNames from "classnames";
import type { ImageProps, ImageStyle } from "expo-image";
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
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
  objectKey?: string;
  sourceType?: "photo" | "media";
}

const AsyncImage = ({
  source,
  objectKey,
  sourceType,
  ...props
}: AsyncImageProps) => {
  const [isLoading, setIsLoading] = useState(true);
  const [currentSource, setCurrentSource] = useState(source);
  const hasRetried = useRef(false);

  // Sync source prop changes (e.g., when parent re-renders with a new image)
  useEffect(() => {
    setCurrentSource(source);
    hasRetried.current = false;
    setIsLoading(true);
  }, [JSON.stringify(source)]);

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

  const handleError = () => {
    if (!objectKey || !sourceType || hasRetried.current) {
      setIsLoading(false);
      return;
    }

    hasRetried.current = true;

    getViewUrlCached(objectKey, sourceType)
      .then((response) => {
        if (response.url) {
          setCurrentSource({ uri: response.url });
        } else {
          setIsLoading(false);
        }
      })
      .catch((error) => {
        Logger.error(
          `[AsyncImage] Failed to refresh presigned URL for ${objectKey}`,
          error,
        );
        setIsLoading(false);
      });
  };

  return (
    <Box className={props.className}>
      <Image
        cachePolicy="memory-disk"
        style={{ flex: 1, width: "100%" }}
        source={currentSource}
        onLoadEnd={() => setIsLoading(false)}
        onError={handleError}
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
