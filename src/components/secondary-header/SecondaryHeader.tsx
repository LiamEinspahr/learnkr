import styles from "./SecondaryHeader.module.css";

type HeaderAction = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
};

type SecondaryHeaderProps = {
  title: string;
  actions?: HeaderAction[];
  className?: string;
  actionsClassName?: string;
  buttonClassName?: string;
};

export default function SecondaryHeader({
  title,
  actions = [],
  className = "",
  actionsClassName = "",
  buttonClassName = "",
}: SecondaryHeaderProps) {
  return (
    <div className={`${styles.wrapper} ${className}`}>
      <div className={styles.left}>
        <h2 className={styles.title}>{title}</h2>
      </div>

      <div className={`${styles.right} ${actionsClassName}`}>
        {actions.map((action, index) => (
          <button
            key={index}
            type="button"
            onClick={action.onClick}
            disabled={action.disabled}
            className={`${styles.secondaryButton} ${buttonClassName}`}
          >
            {action.label}
          </button>
        ))}
      </div>
    </div>
  );
}