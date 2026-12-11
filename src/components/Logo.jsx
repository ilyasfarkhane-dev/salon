import { site } from '../siteConfig';

export default function Logo() {
  return (
    <>
      {site.logo && <img src={site.logo} alt="" className="logo__mark" />}
      <span className="logo__name">{site.name}</span>
    </>
  );
}
