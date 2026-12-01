import { useContext, useState } from "react";
import toast from "react-hot-toast";
import Navbar from "../components/Navbar";
import Card from "../components/Card";
import { EmptyState } from "../components/common/UiPrimitives";
import axiosClient, { getApiErrorMessage } from "../api/axiosClient";
import { userDataContext } from "../context/contexts";

function ProfileAccountForm({ user, onSaved }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axiosClient.patch("/users/me", { name, phone, bio });
      await onSaved();
      toast.success("Profile updated");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update profile"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSaveProfile}
      className="p-6 space-y-4 bg-white border border-gray-200 rounded-2xl"
    >
      <h2 className="text-lg font-bold text-gray-800">Account Details</h2>
      <div>
        <label className="block mb-1 text-xs font-semibold text-gray-600">Name</label>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
        />
      </div>
      <div>
        <label className="block mb-1 text-xs font-semibold text-gray-600">Phone</label>
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
        />
      </div>
      <div>
        <label className="block mb-1 text-xs font-semibold text-gray-600">Bio</label>
        <textarea
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
        />
      </div>
      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700"
      >
        {saving ? "Saving..." : "Save Profile"}
      </button>
    </form>
  );
}

export default function Profile() {
  const { UserData, getCurrentUser } = useContext(userDataContext);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    try {
      await axiosClient.patch("/users/me/password", { currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Could not update password"));
    }
  };

  const favorites = UserData?.favorites || [];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar showCategories={false} />
      <main className="max-w-6xl px-4 py-8 mx-auto space-y-8">
        <h1 className="text-2xl font-bold text-gray-900 md:text-3xl">Profile & Wishlist</h1>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <ProfileAccountForm
            key={`${UserData?._id || "anon"}:${UserData?.updatedAt || ""}`}
            user={UserData}
            onSaved={getCurrentUser}
          />

          <form
            onSubmit={handlePasswordChange}
            className="p-6 space-y-4 bg-white border border-gray-200 rounded-2xl"
          >
            <h2 className="text-lg font-bold text-gray-800">Change Password</h2>
            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-600">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block mb-1 text-xs font-semibold text-gray-600">
                New Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 text-sm font-bold text-white bg-gray-800 rounded-xl hover:bg-gray-900"
            >
              Update Password
            </button>
          </form>
        </div>

        <section>
          <h2 className="mb-4 text-xl font-bold text-gray-800">Saved Wishlist ({favorites.length})</h2>
          {favorites.length === 0 ? (
            <EmptyState
              title="No saved properties"
              description="Click the heart icon on any property card to save it to your wishlist."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 justify-items-center">
              {favorites.map((fav) => (
                <Card key={fav._id} listing={fav} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
