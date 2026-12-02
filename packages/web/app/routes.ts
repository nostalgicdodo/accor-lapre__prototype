import { index, route, type RouteConfig } from "@react-router/dev/routes"

export default [index("routes/my-designs.tsx"), route("designs/:designId", "routes/editor.tsx")] satisfies RouteConfig
