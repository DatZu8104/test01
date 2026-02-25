import { Feather } from "@expo/vector-icons";
import classNames from "classnames";
import { Box } from "./ui/box";

const CustomCheckBox = ({ active }: { active: boolean }) => (
  <Box>
    <Box
      className={classNames(
        "w-[24] h-[24] rounded-full items-center flex justify-center",
        {
          "bg-info-500": active,
        },
        {
          "border border-[#8C8D8D]": !active,
        },
      )}
    >
      {active && <Feather name="check" size={22} color="white" />}
    </Box>
  </Box>
);

export default CustomCheckBox;
