// NativeWind reads tailwind.config.js through Metro, which Jest does not use, so manual
// colour-scheme switching is stubbed here. The tests cover behaviour, not theming.
jest.mock("nativewind", () => ({
  ...jest.requireActual("nativewind"),
  useColorScheme: () => ({
    colorScheme: "light",
    setColorScheme: jest.fn(),
    toggleColorScheme: jest.fn(),
  }),
}));
