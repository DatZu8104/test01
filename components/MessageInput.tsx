import { Input, InputField } from "@/components/ui/input";
import { GroupChannelProps } from "@sendbird/uikit-react-native";

const MessageInput = (props: GroupChannelProps["Input"]) => {
  return (
    <Input variant="rounded" size="xl" className="bg-white mt-6 h-[50px]">
      <InputField placeholder="Type a message..." />
    </Input>
  );
};

export default MessageInput;
