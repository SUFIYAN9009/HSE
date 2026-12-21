
import type { ElementType } from "react";

type MetricCardProps = {
  title: string;
  value: string;
  change: string;
  positive?: boolean;
  description: string;
  icon: ElementType;
  iconClass?: string;
};

export default function MetricCard({
  title,
  value,
  change,
  positive,
  description,
  icon: Icon,
  iconClass = "blue",
}: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span className="metric-title">{title}</span>

        <div className={`metric-icon ${iconClass}`}>
          <Icon size={19} strokeWidth={1.9} />
        </div>
      </div>

      <div className="metric-value">{value}</div>

      <div className="metric-bottom">
        <span
          className={`metric-change ${
            positive === undefined
              ? "neutral"
              : positive
                ? "positive"
                : "negative"
          }`}
        >
          {change}
        </span>

        <span className="metric-description">
          {description}
        </span>
      </div>
    </article>
  );
}
