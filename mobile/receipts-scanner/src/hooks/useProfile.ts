import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import { Linking } from "react-native";

import { formatRounded } from "@/models/money";
import { insightRepository, receiptRepository, userRepository } from "@/repositories";

import { currentUserId, signOut, sync } from "./account";
import { describeMonth } from "./profile";

const HELP_URL = "https://github.com/L1smer/receipt-ai/issues";

function load() {
  const userId = currentUserId();
  const { name, email, currencyCode, monthlyBudgetMinor, createdAt } = userRepository.get(userId);
  // The phone knows when the account signed in here. On a second phone, older receipts tell more.
  const firstReceipt = receiptRepository.firstAddedAt(userId);
  const since = firstReceipt && firstReceipt < createdAt ? firstReceipt : createdAt;

  return {
    name,
    email,
    initial: ([...name][0] ?? "").toUpperCase(),
    receiptCount: receiptRepository.countSaved(userId),
    memberSince: describeMonth(new Date(since), new Date()),
    currencyCode,
    budgetMinor: monthlyBudgetMinor,
    budget: monthlyBudgetMinor === null ? "Not set" : formatRounded(monthlyBudgetMinor, currencyCode),
    areTipsOn: insightRepository.areTipsOn(userId),
  };
}

export function useProfile() {
  const [data, setData] = useState(load);
  const refresh = useCallback(() => setData(load()), []);

  // The settings may have changed on another phone.
  useEffect(() => sync.onChange(refresh), [refresh]);

  /** Runs a change of the signed-in user's settings, and shows the result. */
  const change = (action: (userId: string) => void) => {
    action(currentUserId());
    refresh();
  };

  return {
    ...data,
    version: Constants.expoConfig?.version,
    refresh,
    setName: (name: string) => change((userId) => userRepository.setName(userId, name)),
    setBudget: (minor: number | null) =>
      change((userId) => userRepository.setMonthlyBudget(userId, minor)),
    setCurrency: (code: string) => change((userId) => userRepository.setCurrency(userId, code)),
    setTips: (areOn: boolean) => change((userId) => insightRepository.setTips(userId, areOn)),
    openHelp: () => void Linking.openURL(HELP_URL).catch(() => {}),
    logOut: () => void signOut(),
  };
}
