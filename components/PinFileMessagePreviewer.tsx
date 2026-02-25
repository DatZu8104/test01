import useGetKeyplan from "@/hooks/react-query/useGetKeyplan";
import { FileMessage } from "@/local_packages/chat/message";
import { Ionicons } from "@expo/vector-icons";
import { TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ConstructionMap from "./ConstructionMap";
import Container from "./Container";
import LoadingIndicator from "./LoadingIndicator";
import { Box } from "./ui/box";
import { Center } from "./ui/center";
import { HStack } from "./ui/hstack";
import { Skeleton } from "./ui/skeleton";
import { Text } from "./ui/text";

type Props = {
  onClose: () => void;
  fileMessage: FileMessage;
};

const PinFileMessagePreviewer = ({ onClose, fileMessage }: Props) => {
  const { data, isLoading } = useGetKeyplan();
  const insets = useSafeAreaInsets();
  const pin = fileMessage.data && JSON.parse(fileMessage.data)?.pin;
  const keyplan = data?.keyplans.find(
    (keyplan) => keyplan.id === pin.keyplan_id,
  );

  return (
    <Box className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
      <Container
        as={HStack}
        className="flex-wrap py-4 gap-4 justify-between items-center border-b border-gray-300"
      >
        <TouchableOpacity onPress={onClose}>
          <Ionicons name="arrow-back" size={22} color="black" />
        </TouchableOpacity>
        <Skeleton isLoaded={!isLoading} className="flex-1">
          <Text numberOfLines={1} className="flex-1 color-typography-black">
            {keyplan?.miscellaneous?.filename}
          </Text>
        </Skeleton>
        <Box className="w-22" />
      </Container>
      {isLoading ? (
        <Center className="flex-1">
          <LoadingIndicator hideOverlay />
        </Center>
      ) : (
        <ConstructionMap url={keyplan?.presigned_url} pins={[pin]} />
      )}
    </Box>
  );
};

export default PinFileMessagePreviewer;
