import { Route, Switch } from "wouter";
import Protected from "./_core/Protected";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Employees from "./pages/Employees";
import EmployeeDetail from "./pages/EmployeeDetail";
import Payroll from "./pages/Payroll";
import PayrollDetail from "./pages/PayrollDetail";
import Subscription from "./pages/Subscription";
import Team from "./pages/Team";
import Me from "./pages/Me";
import Leaves from "./pages/Leaves";
import Settings from "./pages/Settings";

export default function App() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/signup" component={Signup} />
      <Route path="/app">
        <Protected>
          <Dashboard />
        </Protected>
      </Route>
      <Route path="/app/employees">
        <Protected>
          <Employees />
        </Protected>
      </Route>
      <Route path="/app/employees/:id">
        <Protected>
          <EmployeeDetail />
        </Protected>
      </Route>
      <Route path="/app/payroll">
        <Protected>
          <Payroll />
        </Protected>
      </Route>
      <Route path="/app/payroll/:id">
        <Protected>
          <PayrollDetail />
        </Protected>
      </Route>
      <Route path="/app/subscription">
        <Protected>
          <Subscription />
        </Protected>
      </Route>
      <Route path="/app/team">
        <Protected>
          <Team />
        </Protected>
      </Route>
      <Route path="/app/leaves">
        <Protected>
          <Leaves />
        </Protected>
      </Route>
      <Route path="/app/settings">
        <Protected>
          <Settings />
        </Protected>
      </Route>
      <Route path="/app/me">
        <Protected>
          <Me />
        </Protected>
      </Route>
      <Route>{() => <div className="p-8">Not found</div>}</Route>
    </Switch>
  );
}
