import React, { useLayoutEffect, useRef } from "react";

// Selco: a text box that grows with its text (from `rows` lines), so short labels take one line and long SMS or
// email texts show in full without a scrollbar of their own
const AutoTextarea = ({ value, rows = 2, style, className = "employee-card-textarea", ...props }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight + 2}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      className={className}
      rows={rows}
      style={{ width: "100%", maxWidth: "100%", margin: 0, overflow: "hidden", resize: "vertical", ...style }}
      value={value}
      {...props}
    />
  );
};

export default AutoTextarea;
