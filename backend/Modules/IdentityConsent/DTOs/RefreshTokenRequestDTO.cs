using System.ComponentModel.DataAnnotations;

namespace FaydHealth.Api.Modules.IdentityConsent.DTOs;

public sealed class RefreshTokenRequestDTO
{
    [Required]
    public required string RefreshToken { get; init; }
}
