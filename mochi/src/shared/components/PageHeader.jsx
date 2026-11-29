// The top of every main page: Mochi's mascot (or an icon), the page title, an optional line
// under the title, and the page's main actions on the right.
export default function PageHeader({ title, mascot, mascotAlt = '', icon: Icon, subtitle, actions }) {
  return (
    <header className="mochi-page-header">
      <div className="mochi-page-header__title">
        {mascot
          ? <img src={mascot} alt={mascotAlt} width="68" height="68" className="mochi-page-header__mascot" />
          : Icon && <Icon size={40} aria-hidden="true" className="mochi-page-header__icon" />}
        <div className="min-w-0">
          <h1 className="mochi-page-title">{title}</h1>
          {subtitle && <div className="mochi-page-header__subtitle">{subtitle}</div>}
        </div>
      </div>
      {actions && <div className="mochi-page-header__actions">{actions}</div>}
    </header>
  )
}
