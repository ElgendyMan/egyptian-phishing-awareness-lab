import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import Awareness from "./pages/Awareness";
import Automation from "./pages/Automation";
import Campaigns from "./pages/Campaigns";
import Dashboard from "./pages/Dashboard";
import Library from "./pages/Library";
import People from "./pages/People";
import Reports from "./pages/Reports";
import SimulationLanding from "./pages/SimulationLanding";
import TrainingLab from "./pages/TrainingLab";
import TrainingTeams from "./pages/TrainingTeams";
import JoinTrainingTeam from "./pages/JoinTrainingTeam";
import Landing from "./pages/Landing";

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path={"/training/:code"} component={SimulationLanding} />
      <Route path={"/lab"} component={TrainingLab} />
      <Route path={"/join-team"} component={JoinTrainingTeam} />
      <Route path={"/"} component={Landing} />
      <Route path={"/dashboard"}><DashboardLayout><Dashboard /></DashboardLayout></Route>
      <Route path={"/campaigns"}><DashboardLayout><Campaigns /></DashboardLayout></Route>
      <Route path={"/people"}><DashboardLayout><People /></DashboardLayout></Route>
      <Route path={"/reports"}><DashboardLayout><Reports /></DashboardLayout></Route>
      <Route path={"/library"}><DashboardLayout><Library /></DashboardLayout></Route>
      <Route path={"/awareness"}><DashboardLayout><Awareness /></DashboardLayout></Route>
      <Route path={"/automation"}><DashboardLayout><Automation /></DashboardLayout></Route>
      <Route path={"/training-teams"}><DashboardLayout><TrainingTeams /></DashboardLayout></Route>
      <Route path={"/404"} component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

// NOTE: About Theme
// - First choose a default theme according to your design style (dark or light bg), than change color palette in index.css
//   to keep consistent foreground/background color across components
// - If you want to make theme switchable, pass `switchable` ThemeProvider and use `useTheme` hook

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        // switchable
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
