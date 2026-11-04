
import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  updateProfile,
  uploadProfilePicture,
} from "../../services/profile.services";

export default function AccountProfile() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name || "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Separate feedback for each section.
  const [photoError, setPhotoError] = useState("");
  const [photoSuccess, setPhotoSuccess] = useState("");
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");

  useEffect(() => {
    setName(user?.name || "");
  }, [user?.name]);

  const handleSave = async (e) => {
    e.preventDefault();

    setProfileError("");
    setProfileSuccess("");
    setSaving(true);

    try {
      const result = await updateProfile({
        name: name.trim(),
      });

      setUser((prev) => ({
        ...prev,
        ...result.data,
      }));

      setProfileSuccess("Your details have been updated.");
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError("");
    setPhotoSuccess("");

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choose a JPG, PNG or WebP image.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Image exceeds 2 MB. Please choose a smaller photo.");
      e.target.value = "";
      return;
    }

    setUploading(true);

    try {
      const result = await uploadProfilePicture(file);

      setUser((prev) => ({
        ...prev,
        profileImageUrl: result.data.profileImageUrl,
      }));

      setPhotoSuccess("Profile photo updated successfully.");
    } catch (err) {
      setPhotoError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const hasNameChanges = name.trim() !== (user?.name || "");

  return (
    <section className="account-profile-page">
      <header className="profile-page-header">
        <div>
          <p className="account-eyebrow">ACCOUNT / PERSONAL DETAILS</p>
          <h1>My Profile</h1>
          <p className="account-subtitle">
             Manage your personal details.
          </p>
        </div>

      </header>

      <div className="profile-card">
        <div className="profile-card-heading">
          <div>
            <p className="profile-section-number">01 / PROFILE IMAGE</p>
            <h2>Your Photo</h2>
            <p>Personalize your account with a profile image.</p>
          </div>
        </div>

        <div className="profile-photo-content">
          <div className="profile-photo-ring">
            <div className="account-profile-avatar">
              {user?.profileImageUrl ? (
                <img
                  src={user.profileImageUrl}
                  alt="Your profile"
                />
              ) : (
                <span>
                  {user?.name?.charAt(0).toUpperCase() || "K"}
                </span>
              )}
            </div>
          </div>

          <div className="profile-photo-details">

            <div className="profile-upload-controls">
              <label
                htmlFor="account-avatar-input"
                className={`account-outline-button ${
                  uploading ? "is-disabled" : ""
                }`}
                aria-disabled={uploading}
              >
                {uploading ? "UPLOADING..." : "CHANGE PHOTO"}
              </label>

              <input
                id="account-avatar-input"
                className="profile-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                disabled={uploading}
                aria-describedby="photo-upload-help photo-upload-feedback"
              />

              <span id="photo-upload-help" className="profile-file-limit">
                JPG, PNG or WebP · Max 2 MB
              </span>
            </div>

            <div id="photo-upload-feedback" aria-live="polite">
              {photoError && (
                <p className="account-inline-message error" role="alert">
                  {photoError}
                </p>
              )}

              {photoSuccess && (
                <p className="account-inline-message success" role="status">
                  {photoSuccess}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="profile-card">
        <div className="profile-card-heading">
          <div>
            <p className="profile-section-number">02 / PERSONAL INFORMATION</p>
            <h2>Personal Details</h2>
            <p>Keep your information accurate and up to date.</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="account-profile-form">
          <div className="account-form-field">
            <label htmlFor="profile-name">FULL NAME</label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setProfileError("");
                setProfileSuccess("");
              }}
              placeholder="Enter your full name"
              autoComplete="name"
              minLength={2}
              maxLength={60}
              required
            />
          </div>

          <div className="account-form-field">
            <label htmlFor="profile-email">EMAIL ADDRESS</label>
            <input
              id="profile-email"
              type="email"
              value={user?.email || ""}
              readOnly
            />
            <p>
              To update your email, visit Account Security.
            </p>
          </div>

          <div aria-live="polite">
            {profileError && (
              <p className="account-inline-message error" role="alert">
                {profileError}
              </p>
            )}

            {profileSuccess && (
              <p className="account-inline-message success" role="status">
                {profileSuccess}
              </p>
            )}
          </div>

          <div className="profile-form-footer">
            <p>Changes to your personal details are saved securely.</p>

            <button
              type="submit"
              className="account-primary-button"
              disabled={saving || uploading || !hasNameChanges}
            >
              {saving ? "SAVING..." : "SAVE CHANGES"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
