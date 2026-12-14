import { insightRepository, receiptRepository, userRepository } from "@/repositories";
import { authApi, session } from "@/services";
import { ApiError } from "@/services/api/client";
import { deleteExport } from "@/services/export/exportService";
import { deletePhotosExcept } from "@/services/images/imageService";

import { deleteAccount } from "./account";

jest.mock("@/repositories", () => ({
  GUEST_USER_ID: "guest",
  insightRepository: { setTips: jest.fn() },
  receiptRepository: { photoPaths: jest.fn(() => ["receipts/other.jpg"]) },
  syncRepository: {},
  userRepository: { erase: jest.fn() },
}));
jest.mock("@/services", () => ({
  authApi: { deleteAccount: jest.fn() },
  session: {
    get: jest.fn(() => ({ status: "signedIn", account: { id: "user-1" } })),
    accessToken: jest.fn(async () => "old"),
    renewAccessToken: jest.fn(async () => "new"),
    signOut: jest.fn(async () => {}),
  },
  syncApi: {},
}));
jest.mock("@/services/network", () => ({ onReconnect: jest.fn() }));
jest.mock("@/services/export/exportService", () => ({ deleteExport: jest.fn() }));
jest.mock("@/services/images/imageService", () => ({ deletePhotosExcept: jest.fn() }));

const onServer = jest.mocked(authApi.deleteAccount);
const signOut = jest.mocked(session.signOut);
const erase = jest.mocked(userRepository.erase);

beforeEach(() => jest.clearAllMocks());

test("deletes the account on the server, signs out, and then clears the phone", async () => {
  onServer.mockResolvedValueOnce();
  await deleteAccount();

  expect(onServer).toHaveBeenCalledWith("old");
  expect(erase).toHaveBeenCalledWith("user-1");
  const [server, out, phone] = [onServer, signOut, erase].map(
    (step) => step.mock.invocationCallOrder[0],
  );
  expect(server).toBeLessThan(out);
  // A sync still under way may not write to the phone once nobody is signed in.
  expect(out).toBeLessThan(phone);

  expect(insightRepository.setTips).toHaveBeenCalledWith("user-1", true);
  expect(receiptRepository.photoPaths).toHaveBeenCalled();
  expect(deletePhotosExcept).toHaveBeenCalledWith(["receipts/other.jpg"]);
  expect(deleteExport).toHaveBeenCalled();
});

test("without the server nothing is deleted and the user stays signed in", async () => {
  onServer.mockRejectedValueOnce(new ApiError("offline"));
  await expect(deleteAccount()).rejects.toHaveProperty("code", "offline");
  expect(signOut).not.toHaveBeenCalled();
  expect(erase).not.toHaveBeenCalled();
  expect(deletePhotosExcept).not.toHaveBeenCalled();
});

test("an access token the server no longer takes is renewed once", async () => {
  onServer.mockRejectedValueOnce(new ApiError("not_authenticated", 401)).mockResolvedValueOnce();
  await deleteAccount();
  expect(onServer.mock.calls).toEqual([["old"], ["new"]]);
  expect(erase).toHaveBeenCalledTimes(1);
});
