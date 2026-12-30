import {
  mdiChevronDown,
  mdiClose,
  mdiCloseCircleOutline,
  mdiEyeOffOutline,
  mdiEyeOutline,
} from "@mdi/js";
import { iconSource } from "./icons";

// Web Awesome's name for each icon that the components in use can show by themselves.
const icons: Record<string, string> = {
  "chevron-down": mdiChevronDown,
  "circle-xmark": mdiCloseCircleOutline,
  eye: mdiEyeOutline,
  "eye-slash": mdiEyeOffOutline,
  xmark: mdiClose,
};

/**
 * The icons inside Web Awesome's own components. The build uses this module in place of Web
 * Awesome's `library.system.js`.
 *
 * When you add a component that shows an icon by itself, add that icon here.
 */
export default {
  name: "system",
  resolver: (name: string) => {
    const path = icons[name];
    return path ? iconSource(path) : "";
  },
};
