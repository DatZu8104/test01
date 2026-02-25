import { tailwindColors } from "@/constants/Colors";
import { StyleSheet, View } from "react-native";

const RemoveIcon = () => {
  return (
    <View style={styles.removeIcon}>
      <View style={styles.removeLine} />
    </View>
  );
};

const styles = StyleSheet.create({
  removeIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: tailwindColors.error[500],
    alignItems: "center",
    justifyContent: "center",
  },
  removeLine: {
    width: 10,
    height: 1.5,
    backgroundColor: tailwindColors.error[500], // red-600
  },
});

export default RemoveIcon;
