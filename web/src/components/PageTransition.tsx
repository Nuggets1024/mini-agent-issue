import { useLocation } from "react-router-dom";

/**
 * 只做 enter 动画（不做 exit），避免双阶段中间空白闪烁。
 * key 变化时 React 直接重挂载子树，CSS 动画从 opacity:0.4 柔和淡入到 1。
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  return (
    <div key={loc.pathname + loc.search} className="page-surface">
      {children}
    </div>
  );
}
