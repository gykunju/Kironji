import { NavLink } from "react-router-dom";
import { GoHome, GoHomeFill } from "react-icons/go";
import { BsCalendar2Event, BsCalendar2EventFill } from "react-icons/bs";
import { IoImagesOutline, IoImages, IoGameControllerOutline, IoGameController } from "react-icons/io5";
import { TbHeart, TbHeartFilled } from "react-icons/tb";
import { IoChatbubbleEllipsesOutline, IoChatbubbleEllipsesSharp } from "react-icons/io5";

const navItems = [
  { to: "/", label: "Home", Icon: GoHome, ActiveIcon: GoHomeFill },
  { to: "/events", label: "Events", Icon: BsCalendar2Event, ActiveIcon: BsCalendar2EventFill },
  { to: "/games", label: "Games", Icon: IoGameControllerOutline, ActiveIcon: IoGameController },
  { to: "/chats", label: "Chats", Icon: IoChatbubbleEllipsesOutline, ActiveIcon: IoChatbubbleEllipsesSharp },
  { to: "/memories", label: "Gallery", Icon: IoImagesOutline, ActiveIcon: IoImages },
  { to: "/wishlist", label: "WishList", Icon: TbHeart, ActiveIcon: TbHeartFilled },
];

function Navigation() {
  return (
    <div
      className="fixed left-3 right-3 z-50 flex justify-center pointer-events-none"
      style={{ bottom: "max(12px, env(safe-area-inset-bottom, 12px))" }}
    >
      <nav
        className="pointer-events-auto w-full max-w-xl flex items-center justify-between px-1.5 py-2 rounded-full backdrop-blur-xl border-[1.5px]"
        style={{
          backgroundColor: "var(--bg-nav)",
          borderColor: "var(--border-card)",
          boxShadow: "var(--card-shadow)",
        }}
      >
        {navItems.map((item) => {
          const ActiveIconComponent = item.ActiveIcon;
          const IconComponent = item.Icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className="flex flex-col items-center justify-center flex-1 py-1 rounded-full transition-all duration-200 relative group"
              style={{ minWidth: 0 }}
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <ActiveIconComponent size={20} style={{ color: "var(--text-main)" }} />
                  ) : (
                    <IconComponent size={20} style={{ color: "var(--text-muted)" }} />
                  )}
                  <span
                    className="text-[10px] mt-0.5 tracking-tight truncate"
                    style={{
                      color: isActive ? "var(--text-main)" : "var(--text-muted)",
                      fontWeight: isActive ? 700 : 500,
                    }}
                  >
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

export default Navigation;
