import {feedback as notify} from "../../utils/notify";
import Form from "../../components/Form";

import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  updateProfile,
  uploadProfilePicture,
} from "../../services/profile.services";

function Profile() {
  const { user, setUser } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const result = await updateProfile({
        name: name.trim(),
      });

      setUser((previous) => ({
        ...previous,
        ...result.data,
      }));

      notify.success("Profile updated successfully");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPEG, PNG and WebP images are allowed");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Image must be smaller than 2 MB");
      e.target.value = "";
      return;
    }

    setUploading(true);
    setError("");
    setSuccess("");

    try {
      const result = await uploadProfilePicture(file);

      setUser((previous) => ({
        ...previous,
        profileImageUrl: result.data.profileImageUrl,
      }));

      notify.success("Profile picture updated successfully");
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const inputStyle = {
    width: "100%",
    padding: "12px",
    marginTop: "8px",
    backgroundColor: "#1c1c20",
    color: "#f5f5f4",
    border: "1px solid #303036",
    borderRadius: "6px",
    boxSizing: "border-box",
    fontSize: "14px",
  };

  return (
    <main
      style={{
        padding: "40px",
        maxWidth: "600px",
        minHeight: "100vh",
        backgroundColor: "#09090b",
        color: "#f5f5f4",
      }}
    >
      <h1
        style={{
          fontFamily: "Michroma, sans-serif",
          fontSize: "24px",
          marginBottom: "32px",
        }}
      >
        MY PROFILE
      </h1>

      {/* Profile Picture Section */}
      <div style={{ marginBottom: "32px" }}>
        {user?.profileImageUrl ? (
          <img
            src={user.profileImageUrl}
            alt="Your profile"
            style={{
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              objectFit: "cover",
              border: "1px solid #303036",
            }}
          />
        ) : (
          <div
            style={{
              width: "100px",
              height: "100px",
              borderRadius: "50%",
              backgroundColor: "#27272a",
              display: "grid",
              placeItems: "center",
              color: "#a1a1aa",
              fontSize: "12px",
            }}
          >
            No Photo
          </div>
        )}

        <div style={{ marginTop: "16px" }}>
          <label
            htmlFor="profile-image"
            style={{
              display: "block",
              marginBottom: "8px",
              color: "#d4d4d8",
            }}
          >
            Change Profile Picture
          </label>

          <input
            id="profile-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageUpload}
            disabled={uploading}
            style={{
              ...inputStyle,
              cursor: uploading ? "not-allowed" : "pointer",
            }}
          />
        </div>

        {uploading && (
          <p style={{ color: "#a1a1aa" }}>
            Uploading image...
          </p>
        )}
      </div>

      {/* Update Profile Form */}
      <Form onSubmit={handleSubmit}>
        <label
          htmlFor="profile-name"
          style={{
            display: "block",
            color: "#d4d4d8",
          }}
        >
          Full Name
        </label>

        <input
          id="profile-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={60}
          required
          style={inputStyle}
        />

        <p style={{ color: "#a1a1aa", marginTop: "24px" }}>
          Email:{" "}
          <span style={{ color: "#f5f5f4" }}>
            {user?.email}
          </span>
        </p>

        <p style={{ color: "#a1a1aa" }}>
          Role:{" "}
          <span style={{ color: "#f5f5f4" }}>
            {user?.role}
          </span>
        </p>

        {error && (
          <p role="alert" style={{ color: "#f87171" }}>
            {error}
          </p>
        )}

        {success && (
          <p role="status" style={{ color: "#4ade80" }}>
            {success}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          style={{
            marginTop: "20px",
            padding: "14px 24px",
            backgroundColor: "#f5f5f4",
            color: "#09090b",
            border: "none",
            borderRadius: "6px",
            cursor: loading ? "not-allowed" : "pointer",
            fontWeight: "600",
          }}
        >
          {loading ? "Saving..." : "Save Changes"}
        </button>
      </Form>
    </main>
  );
}

export default Profile;
