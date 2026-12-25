// Mocks shared by every test.

// Swiping cannot be simulated in tests: render the row and nothing else. The remove action is
// tested through the accessibility action that SwipeToRemove adds.
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ children }: { children: unknown }) => <View>{children as never}</View>,
  };
});
