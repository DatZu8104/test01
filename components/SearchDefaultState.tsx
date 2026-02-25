import { Image } from "expo-image";

import { Center } from "@/components/ui/center";

const SearchDefaultState = () => {
  return (
    <Center className="flex-1 mt-52">
      <Image
        source={require("@/assets/images/default-search.png")}
        style={{ width: 182, height: 175 }}
        contentFit="contain"
      />
    </Center>
  );
};

export default SearchDefaultState;
