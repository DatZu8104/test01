import CustomAvatar from "@/components/CustomAvatar";
import CloseIcon from "@/components/svg/CloseIcon";
import { HStack } from "@/components/ui/hstack";
import { Pressable, Text } from "react-native";
import { SelectedUser } from "../types/invite-flow";

interface SelectedUserChipProps {
  user: SelectedUser;
  onUserDeselect?: (userId: string) => void;
}

export const SelectedUserChip = ({
  user,
  onUserDeselect,
}: SelectedUserChipProps) => {
  return (
    <HStack
      className="items-center gap-2 rounded-full border border-info-200 pr-2 bg-blue-50 p-1 w-max max-w-[220px]"
      key={user.id}
    >
      <CustomAvatar
        userName={user.name}
        profileUrl={user.profileUrl}
        size="sm"
      />
      <Text
        className=" font-medium text-[16px] text-info-600 max-w-[140px]"
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {user.name || user.phoneNumber}
      </Text>
      <Pressable
        onPress={() => onUserDeselect?.(user.id)}
        className="rounded-full p-1"
      >
        <CloseIcon />
      </Pressable>
    </HStack>
  );
};
