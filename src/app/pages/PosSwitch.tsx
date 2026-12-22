import { isSalonTenant } from "@/app/utils";
import Pos from "./Pos";
import SalonPos from "./SalonPos";

export default function PosSwitch() {
  return isSalonTenant() ? <SalonPos /> : <Pos />;
}
