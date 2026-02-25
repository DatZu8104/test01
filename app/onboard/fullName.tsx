import { Center } from "@/components/ui/center";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";

import { Button, ButtonText } from "@/components/ui/button";
import { ArrowRightIcon, Icon } from "@/components/ui/icon";
import { Input, InputField } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { useOnboardUser } from "@/hooks/useOnboardUser";
import { useTranslation } from "react-i18next";
import { useAuth0 } from "react-native-auth0";

export default function FullNameScreen() {
  const { t } = useTranslation("onboard");
  const router = useRouter();
  const { user: auth0User } = useAuth0();
  const { onboardUser, setOnboardUser } = useOnboardUser();

  const fullName = auth0User?.userName;

  useEffect(() => {
    if (fullName) {
      setOnboardUser({ fullName });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullName]);

  return (
    <Center className="flex-1 bg-primary-0">
      <VStack className="flex-1 w-4/5 justify-between">
        <VStack>
          <Text className="text-white text-3xl font-semibold">
            {t("fullName.title")}
          </Text>
          <Text className="text-[#BED0EA] mb-8">{t("fullName.subtitle")}</Text>
          <Input
            className="border-gray-200 rounded-lg data-[focus=true]:border-gray-200"
            size="xl"
          >
            <InputField
              placeholder={t("fullName.placeholder")}
              className="text-white"
              value={onboardUser.fullName}
              onChangeText={(text: string) => {
                setOnboardUser({ fullName: text });
              }}
            />
          </Input>
        </VStack>
        <VStack />
      </VStack>
      <VStack className="mb-20">
        <Center>
          <Button
            className="bg-white h-[40px] rounded-lg flex items-center justify-center"
            size="lg"
            variant="solid"
            action="primary"
            disabled={!onboardUser.fullName}
            onPress={() => router.push("/onboard/displayName")}
          >
            <ButtonText className="text-primary-700 flex">
              {t("fullName.next")}
            </ButtonText>
            <Icon
              as={ArrowRightIcon}
              className="text-primary-700 w-[18px] h-[18px]"
            />
          </Button>
        </Center>
      </VStack>
    </Center>
  );
}
