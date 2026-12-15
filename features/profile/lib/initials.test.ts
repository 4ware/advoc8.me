import { expect, test } from "bun:test"
import { getInitials } from "./initials"

test.each([
  ["Julia Meyer", "JM"],
  ["Dr. Anna von Berg", "DB"],
  ["Julia", "J"],
])("initials of %s", (name, initials) => expect(getInitials(name)).toBe(initials))
