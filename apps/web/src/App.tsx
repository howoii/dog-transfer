import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./api/query";
import { Toaster } from "./components/Toaster";
import { HomePage } from "./pages/HomePage";
import { PairPage } from "./pages/PairPage";

export function App() {
  const isPair = window.location.pathname.startsWith("/pair");
  return (
    <QueryClientProvider client={queryClient}>
      {isPair ? <PairPage /> : <HomePage />}
      <Toaster />
    </QueryClientProvider>
  );
}
