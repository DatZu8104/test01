import { View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { SelectedUserChip } from "@/app/project/[id]/components/SelectedUserChip";
import { ContactType } from "@/app/project/[id]/types/invite-flow";
import type { User } from "@/hooks/useGetUsers";

interface SelectedUsersChipListProps {
  users: User[];
  onUserDeselect: (userId: string) => void;
  className?: string;
}
const SelectedUsersChipList = ({
  users,
  onUserDeselect,
  className = "bg-white border border-[#DDDCDB] py-3 px-4",
}: SelectedUsersChipListProps) => {
  if (users.length === 0) {
    return null;
  }
  return (
    <View className={className}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 0 }}
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            width: Math.max(Math.ceil(users.length / 2) * 200, 400),
            minWidth: 400,
          }}
        >
          {users.map((user, index) => (
            <View
              key={user.user_uuid || `selected-user-${index}`}
              style={{
                paddingHorizontal: 4,
                paddingVertical: 2,
              }}
            >
              <SelectedUserChip
                user={{
                  id: user.user_uuid,
                  name: user.display_name,
                  phoneNumber: user.phone_number,
                  profileUrl: user.profile_url || undefined,
                  type: ContactType.COLLABORATOR,
                }}
                onUserDeselect={() => onUserDeselect(user.user_uuid)}
              />
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
};

export default SelectedUsersChipList;
