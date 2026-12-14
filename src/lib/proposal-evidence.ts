export function formatProposalCount(value: number | null | undefined) {
  if (value === null) return "Ẩn để bảo vệ nhóm nhỏ";
  return value === undefined ? "Chưa có số liệu" : value.toLocaleString("vi-VN");
}

export function eligibleProposalCount(valid: number | null | undefined, outside: number | null | undefined) {
  if (valid === null || outside === null) return null;
  return valid === undefined || outside === undefined ? undefined : Math.max(0, valid - outside);
}
