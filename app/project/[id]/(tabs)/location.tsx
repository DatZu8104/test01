import { Button, ButtonText } from "@/components/ui/button";
import { Center } from "@/components/ui/center";
import { Text } from "@/components/ui/text";
import * as Location from "expo-location";
import { EventSubscription } from "expo-notifications";
import { Barometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const LocationScreen = () => {
  const { t } = useTranslation("project");
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [{ pressure, relativeAltitude }, setData] = useState({
    pressure: 0,
    relativeAltitude: 0,
  });
  const baroSubscriptions = useRef<EventSubscription>();

  useEffect(() => {
    const getLocation = async () => {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.BestForNavigation,
      });

      setLocation(location);
    };
    Barometer.addListener(setData as any);

    getLocation();

    return () => {
      if (baroSubscriptions.current) {
        Barometer.removeAllListeners();
      }
    };
  }, []);

  const openGGMap = (
    longitude: number | undefined,
    latitude: number | undefined,
  ) => {
    if (!longitude || !latitude) {
      return;
    }

    const url =
      Platform.OS === "ios"
        ? `comgooglemaps://?q=${latitude},${longitude}` // For iOS
        : `geo:${latitude},${longitude}?q=${latitude},${longitude}`; // For Android

    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) {
          Linking.openURL(url);
        } else {
          const fallbackUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;
          Linking.openURL(fallbackUrl);
        }
      })
      .catch((err) => console.error("An error occurred", err));
  };

  return (
    <SafeAreaView className="flex-1">
      <Center className="flex-1">
        <Text>
          {t("location.yourLocation")}{" "}
          {`lat: ${location?.coords.latitude}, long: ${location?.coords.longitude}`}
        </Text>
        <Text>
          {t("location.pressure")}: {pressure} {t("location.hPa")}
        </Text>
        <Text>
          {t("location.distanceFromGround")}: {location?.coords.altitude}{" "}
          {t("location.meters")}
        </Text>
        <Button
          onPress={() =>
            openGGMap(location?.coords.longitude, location?.coords.latitude)
          }
          variant="solid"
          className="mt-4"
        >
          <ButtonText>{t("location.viewInGoogleMap")}</ButtonText>
        </Button>
      </Center>
    </SafeAreaView>
  );
};

export default LocationScreen;
