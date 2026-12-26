using FaydHealth.Api.Modules.IdentityConsent.DTOs;
using FaydHealth.Api.Modules.IdentityConsent.Services;
using FaydHealth.Api.Shared.Auditing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FaydHealth.Api.Modules.IdentityConsent.Controllers;

[ApiController]
[Route("api/v1/auth/patient")]
public sealed class PatientAuthController(
    IPatientStore patientStore,
    IOtpService otpService,
    ITokenService tokenService,
    IRefreshTokenStore refreshTokenStore,
    IAuditLogger auditLogger,
    TimeProvider timeProvider) : ControllerBase
{
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<MfaChallengeResponseDTO>> Login(
        [FromBody] PatientLoginDTO dto,
        CancellationToken cancellationToken)
    {
        var patient = await patientStore.FindByFaydaIdAsync(dto.FaydaId, cancellationToken);
        if (patient is null)
        {
            // Do not reveal whether a Fayda ID is registered.
            return Accepted();
        }

        var challenge = await otpService.IssueAsync(patient.Phone, OtpPurpose.PatientLogin, patient.Id, cancellationToken);
        if (challenge.Status != OtpIssueStatus.Success)
        {
            return challenge.Status == OtpIssueStatus.RateLimited
                ? Problem(title: "Too many verification codes requested.", statusCode: StatusCodes.Status429TooManyRequests)
                : Problem(title: "Verification code could not be sent.", statusCode: StatusCodes.Status400BadRequest);
        }

        await auditLogger.RecordAsync(AuditEvent.Create(
            timeProvider.GetUtcNow(),
            "patient.login",
            "otp-sent",
            patientId: patient.Id), cancellationToken);

        return Accepted(new MfaChallengeResponseDTO
        {
            ChallengeId = challenge.ChallengeId!.Value,
            ExpiresAt = challenge.ExpiresAt!.Value
        });
    }

    [HttpPost("login/verify")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthTokenResponseDTO>> VerifyLogin(
        [FromBody] PatientLoginVerifyDTO dto,
        CancellationToken cancellationToken)
    {
        var verification = await otpService.VerifyAsync(dto.ChallengeId, dto.Code, cancellationToken);
        if (verification.Status != OtpVerificationStatus.Success || verification.Purpose != OtpPurpose.PatientLogin)
        {
            return verification.Status == OtpVerificationStatus.TooManyAttempts
                ? Problem(title: "Too many verification attempts.", statusCode: StatusCodes.Status429TooManyRequests)
                : Problem(title: "The verification code is invalid or has expired.", statusCode: StatusCodes.Status400BadRequest);
        }

        var patient = await patientStore.GetAsync(verification.SubjectId!.Value, cancellationToken);
        if (patient is null)
        {
            return Unauthorized();
        }

        await auditLogger.RecordAsync(AuditEvent.Create(
            timeProvider.GetUtcNow(),
            "patient.login",
            "verified",
            actorId: patient.Id,
            actorRole: Shared.Authorization.AuthorizationRoles.Patient,
            patientId: patient.Id), cancellationToken);

        return Ok(BuildTokenResponse(patient));
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthTokenResponseDTO>> Refresh(
        [FromBody] RefreshTokenRequestDTO dto,
        CancellationToken cancellationToken)
    {
        if (!refreshTokenStore.TryConsume(dto.RefreshToken, out var session)
            || session.SubjectKind != "patient")
        {
            return Unauthorized();
        }

        var patient = await patientStore.GetAsync(session.SubjectId, cancellationToken);
        if (patient is null)
        {
            return Unauthorized();
        }

        return Ok(BuildTokenResponse(patient));
    }

    private AuthTokenResponseDTO BuildTokenResponse(FaydHealth.Api.Modules.IdentityConsent.Models.Patient patient)
    {
        var token = tokenService.CreatePatientToken(patient.Id, patient.FullName);
        return new AuthTokenResponseDTO
        {
            AccessToken = token.AccessToken,
            TokenType = "Bearer",
            ExpiresAt = token.ExpiresAt,
            Role = Shared.Authorization.AuthorizationRoles.Patient,
            RefreshToken = refreshTokenStore.Issue(patient.Id, "patient"),
            FullName = patient.FullName,
            PhoneNumber = patient.Phone
        };
    }
}
