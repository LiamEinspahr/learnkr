import { Link } from "react-router-dom";
import { useNavItems } from "../../settings/uiLabels";
import styles from "./PrimaryHeader.module.css";

/* The links and their order come from APP_PAGES; their text can be renamed in Settings. */
export default function PrimaryHeader() {
  const navItems = useNavItems();

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        {navItems.map((item) => (
          <Link key={item.path} to={item.path} className={styles.primaryheader}>
            {item.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
