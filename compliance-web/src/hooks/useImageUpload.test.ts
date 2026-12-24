import { beforeEach, describe, expect, it, vi } from "vitest";
import { useFetchPresignedGetURL, useImageUpload } from "./useImageUpload";

const mocks = vi.hoisted(() => ({
  requestAxios: vi.fn(),
  requestDocumentAPI: vi.fn(),
}));

vi.mock("@/utils/axiosUtils", () => mocks);

// Hand the mutation options straight back so the requests each hook makes can be inspected
vi.mock("@tanstack/react-query", () => ({
  useMutation: (options: unknown) => options,
}));

type Mutation<T> = { mutationFn: (variables: T) => Promise<unknown> };

const RELATIVE_URL = "compliance/inspections/7/requirements-images/uuid.jpg";

describe("image storage requests", () => {
  beforeEach(() => {
    mocks.requestAxios.mockReset().mockResolvedValue(undefined);
    mocks.requestDocumentAPI.mockReset().mockResolvedValue({
      presigned_url: "https://example.com/presigned-url",
      relative_url: RELATIVE_URL,
    });
  });

  it("uploads images as private files", async () => {
    const file = new File(["image"], "photo.jpg");
    const { mutationFn } = useImageUpload(vi.fn()) as unknown as Mutation<{
      inspectionId: number;
      fileName: string;
      file: File;
    }>;

    await mutationFn({ inspectionId: 7, fileName: "photo.jpg", file });

    expect(mocks.requestDocumentAPI).toHaveBeenCalledTimes(2);
    mocks.requestDocumentAPI.mock.calls.forEach(([options]) => {
      expect(options.params ?? {}).not.toHaveProperty("public-read");
    });
    expect(mocks.requestAxios).toHaveBeenCalledWith({
      url: "https://example.com/presigned-url",
      method: "put",
      data: file,
      headers: { "Content-Type": "application/octet-stream" },
    });
  });

  it("does not ask for public access when fetching a download link", async () => {
    const { mutationFn } = useFetchPresignedGetURL(
      vi.fn()
    ) as unknown as Mutation<string>;

    await mutationFn(RELATIVE_URL);

    expect(mocks.requestDocumentAPI).toHaveBeenCalledWith({
      url: "/storage-operations/presigned-urls",
      method: "post",
      data: { relative_url: RELATIVE_URL, action: "GET" },
    });
  });
});
