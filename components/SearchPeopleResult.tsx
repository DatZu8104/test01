import { useState } from "react";
import { TouchableOpacity } from "react-native";

import type { User } from "@/api/user";
import { highlightSearchText } from "@/utils/highlightText";

import CustomAvatar from "./CustomAvatar";
import UserContactModal from "./UserContactModal";
import { Box } from "./ui/box";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";

type Props = {
  user: User;
  searchQuery?: string;
  isLastItem?: boolean;
};

const SearchPeopleResult = ({ user, searchQuery, isLastItem }: Props) => {
  const [isModalVisible, setIsModalVisible] = useState(false);

  const handlePress = () => {
    setIsModalVisible(true);
  };
  const displayName =
    user.display_name ||
    `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
    "User";

  return (
    <>
      <TouchableOpacity onPress={handlePress}>
        <HStack className="gap-4 items-center">
          <CustomAvatar
            size="md"
            userName={displayName || user.phone_number || "User"}
            profileUrl={user.profile_url || undefined}
          />
          <Box
            className="flex-1 py-3"
            style={
              !isLastItem && {
                borderBottomWidth: 0.5,
                borderBottomColor: "#B3B3B3",
              }
            }
          >
            {searchQuery ? (
              highlightSearchText({
                text: displayName,
                searchQuery: searchQuery || "",
                highlightStyle: { color: "#404040", fontWeight: "bold" },
                defaultStyle: { color: "#111827" },
                numberOfLines: 1,
                ellipsizeMode: "tail",
                fontSize: 18,
              })
            ) : (
              <Box>
                <Text
                  size="md"
                  className="color-typography-900 font-semibold"
                  numberOfLines={1}
                >
                  {displayName}
                </Text>
              </Box>
            )}
            {user.phone_number && (
              <Box className="mt-1">
                {searchQuery ? (
                  highlightSearchText({
                    text: user.phone_number,
                    searchQuery: searchQuery || "",
                    highlightStyle: { color: "#404040", fontWeight: "bold" },
                    defaultStyle: { color: "#6B7280" },
                    numberOfLines: 1,
                    ellipsizeMode: "tail",
                    fontSize: 14,
                  })
                ) : (
                  <Text
                    size="sm"
                    className="color-typography-500"
                    numberOfLines={1}
                  >
                    {user.phone_number}
                  </Text>
                )}
              </Box>
            )}
          </Box>
        </HStack>
      </TouchableOpacity>
      <UserContactModal
        visible={isModalVisible}
        user={user}
        onClose={() => setIsModalVisible(false)}
      />
    </>
  );
};

export default SearchPeopleResult;
