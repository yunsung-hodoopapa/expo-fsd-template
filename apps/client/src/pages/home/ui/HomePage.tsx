import { StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function HomePage() {
  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Expo FSD Template</Text>
      <Text style={styles.path}>src/pages/home/ui/HomePage.tsx</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 24,
    backgroundColor: "#F8FAFC",
  },
  title: {
    color: "#0F172A",
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  path: {
    color: "#475569",
    fontFamily: "monospace",
    textAlign: "center",
  },
});
